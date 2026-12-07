package com.b2bsync.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.b2bsync.backend.repo.AccountRepo;
import static org.assertj.core.api.Assertions.assertThat;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.*;

@SpringBootTest(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:test",
      "JWT_SECRET=local-test-only-00000000000000000000"
    })
@AutoConfigureMockMvc
class OperationsTest {
  @Autowired MockMvc mvc;
  @Autowired AccountRepo accounts;

  @Test
  void doesNotSeedDemoAccountWithoutDemoProfile() {
    assertThat(accounts.count()).isZero();
  }

  private String bearer(String user) {
    var key =
        Keys.hmacShaKeyFor("local-test-only-00000000000000000000".getBytes(StandardCharsets.UTF_8));
    return "Bearer "
        + Jwts.builder()
            .subject(user)
            .expiration(Date.from(Instant.now().plusSeconds(60)))
            .signWith(key, Jwts.SIG.HS256)
            .compact();
  }

  private ResultActions send(String path, String user, String json) throws Exception {
    return mvc.perform(
        post(path)
            .header("Authorization", bearer(user))
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  @Test
  void reconcilesAndSharesOperationsWhileProtectingIngestion() throws Exception {
    String connection =
        """
        {"id":"store","platform":"fake-ecommerce"}
        """;
    String sale =
        """
        {"eventId":"s1","type":"SALE","saleReference":"order","saleAmount":100,"expectedAmount":90}
        """;
    String payout =
        """
        {"eventId":"p1","type":"PAYOUT","saleReference":"order","receivedAmount":85}
        """;
    String hook = "/integrations/store/webhooks";
    mvc.perform(post(hook)).andExpect(status().isUnauthorized());
    send("/api/connections", "alice", connection).andExpect(status().isCreated());
    send("/api/connections", "bob", connection).andExpect(status().isConflict());
    send(hook, "bob", sale).andExpect(status().isNotFound());
    send(hook, "alice", sale).andExpect(status().isNoContent());
    send(hook, "alice", sale).andExpect(status().isNoContent());
    send(hook, "alice", payout).andExpect(status().isNoContent());
    send(hook, "alice", payout).andExpect(status().isNoContent());
    mvc.perform(get("/api/operations").header("Authorization", bearer("alice")))
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].status").value("DIVERGENT"))
        .andExpect(jsonPath("$[0].receivedAmount").value(85));
    mvc.perform(get("/api/operations").header("Authorization", bearer("bob")))
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].saleReference").value("order"));
    mvc.perform(get("/api/operations")).andExpect(status().isUnauthorized());
  }
}
