package com.b2bsync.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.b2bsync.backend.auth.DemoAccountSeed;
import com.b2bsync.backend.repo.AccountRepo;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:login",
    "JWT_SECRET=local-test-only-00000000000000000000",
    "AUTH_TOKEN_TTL_SECONDS=60"
})
@ActiveProfiles("demo")
@AutoConfigureMockMvc
class LoginTest {
  @Autowired MockMvc mvc;
  @Autowired AccountRepo accounts;
  @Autowired PasswordEncoder passwords;
  @Autowired DemoAccountSeed seed;
  @Autowired ObjectMapper json;

  @Test
  void demoSeedIsIdempotentAndHashesPassword() throws Exception {
    var account = accounts.findById("Admin").orElseThrow();
    assertThat(account.passwordHash).isNotEqualTo("Admin");
    assertThat(passwords.matches("Admin", account.passwordHash)).isTrue();
    seed.run(new DefaultApplicationArguments());
    assertThat(accounts.count()).isEqualTo(1);
    assertThat(accounts.findById("Admin").orElseThrow().passwordHash).isEqualTo(account.passwordHash);
  }

  @Test
  void loginIssuesTokenForInternalApiOnly() throws Exception {
    var response = mvc.perform(post("/auth/login")
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"username\":\"Admin\",\"password\":\"Admin\"}"))
        .andExpect(status().isOk())
        .andExpect(header().string("Cache-Control", "no-store"))
        .andExpect(jsonPath("$.expiresIn").value(60))
        .andReturn().getResponse();
    String token = json.readTree(response.getContentAsString()).get("accessToken").asText();
    mvc.perform(get("/api/operations").header("Authorization", "Bearer " + token))
        .andExpect(status().isOk());
    mvc.perform(get("/api/operations")).andExpect(status().isUnauthorized());
  }

  @Test
  void rejectsInvalidCredentials() throws Exception {
    for (String credentials : new String[] {
        "{\"username\":\"Admin\",\"password\":\"wrong\"}",
        "{\"username\":\"unknown\",\"password\":\"Admin\"}",
        "{}"
    }) {
      mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
          .andExpect(status().isUnauthorized());
    }
  }
}
