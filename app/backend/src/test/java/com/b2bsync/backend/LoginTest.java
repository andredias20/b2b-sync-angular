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
    var account = accounts.findById("admin").orElseThrow();
    assertThat(account.passwordHash).isNotEqualTo("admin");
    assertThat(passwords.matches("admin", account.passwordHash)).isTrue();
    seed.run(new DefaultApplicationArguments());
    assertThat(accounts.findById("demo")).isPresent();
    assertThat(accounts.findById("admin").orElseThrow().role).isEqualTo("ADMIN");
    assertThat(accounts.findById("demo").orElseThrow().role).isEqualTo("VIEWER");
    assertThat(accounts.findById("admin").orElseThrow().passwordHash).isEqualTo(account.passwordHash);
  }

  @Test
  void loginIssuesTokenForInternalApiOnly() throws Exception {
    var response = mvc.perform(post("/auth/login")
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"username\":\"admin\",\"password\":\"admin\"}"))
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
        "{\"username\":\"admin\",\"password\":\"wrong\"}",
        "{\"username\":\"unknown\",\"password\":\"admin\"}",
        "{}"
    }) {
      mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
          .andExpect(status().isUnauthorized());
    }
  }
  private String login(String username, String password) throws Exception {
    var result = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(java.util.Map.of("username", username, "password", password))))
        .andExpect(status().isOk()).andReturn().getResponse();
    return "Bearer " + json.readTree(result.getContentAsString()).get("accessToken").asText();
  }

  @Test
  void permissionsAndPasswordChangesAreEnforced() throws Exception {
    String admin = login("admin", "admin");
    String demo = login("demo", "demo");
    mvc.perform(get("/api/account").header("Authorization", admin))
        .andExpect(jsonPath("$.passwordChangeAllowed").value(false));
    for (String bearer : new String[] {admin, demo}) {
      mvc.perform(post("/api/account/password").header("Authorization", bearer)
          .contentType(MediaType.APPLICATION_JSON).content("{\"currentPassword\":\"admin\",\"newPassword\":\"new-password\"}"))
          .andExpect(status().isForbidden());
    }
    String body = "{\"username\":\"new-user\",\"password\":\"initial-password\"}";
    mvc.perform(post("/api/users").header("Authorization", demo).contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/connections").header("Authorization", demo).contentType(MediaType.APPLICATION_JSON)
        .content("{\"id\":\"forbidden\",\"platform\":\"fake-ecommerce\"}"))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/users").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isCreated());
    mvc.perform(post("/api/users").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isConflict());
    String user = login("new-user", "initial-password");
    mvc.perform(get("/api/account").header("Authorization", user))
        .andExpect(jsonPath("$.passwordChangeAllowed").value(true));
    mvc.perform(post("/api/users").header("Authorization", user).contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/account/password").header("Authorization", user).contentType(MediaType.APPLICATION_JSON)
        .content("{\"currentPassword\":\"wrong\",\"newPassword\":\"updated-password\"}"))
        .andExpect(status().isBadRequest());
    mvc.perform(post("/api/account/password").header("Authorization", user).contentType(MediaType.APPLICATION_JSON)
        .content("{\"currentPassword\":\"initial-password\",\"newPassword\":\"updated-password\"}"))
        .andExpect(status().isNoContent());
    login("new-user", "updated-password");
    mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void migratesLegacyAdminPreservingOwnership() {
    var current = accounts.findById("admin").orElseThrow();
    String owner = current.userId;
    accounts.delete(current);
    accounts.flush();
    accounts.saveAndFlush(new com.b2bsync.backend.domain.Account("Admin", passwords.encode("Admin"), owner));
    seed.run(new DefaultApplicationArguments());
    assertThat(accounts.existsById("Admin")).isFalse();
    var migrated = accounts.findById("admin").orElseThrow();
    assertThat(migrated.userId).isEqualTo(owner);
    assertThat(migrated.role).isEqualTo("ADMIN");
    assertThat(passwords.matches("admin", migrated.passwordHash)).isTrue();
  }

  @Test
  void onlyAdminCanListAndPromoteRegularUsers() throws Exception {
    String admin = login("admin", "admin");
    String demo = login("demo", "demo");
    mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/users").header("Authorization", demo)).andExpect(status().isForbidden());
    mvc.perform(get("/api/users").header("Authorization", admin))
        .andExpect(status().isOk()).andExpect(jsonPath("$[0].passwordHash").doesNotExist())
        .andExpect(jsonPath("$[0].userId").doesNotExist());
    mvc.perform(post("/api/users").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
        .content("{\"username\":\"promoted-user\",\"password\":\"initial-password\"}"))
        .andExpect(status().isCreated());
    String user = login("promoted-user", "initial-password");
    String promotion = "{\"username\":\"promoted-user\"}";
    mvc.perform(get("/api/users").header("Authorization", user)).andExpect(status().isForbidden());
    mvc.perform(post("/api/users/promote").header("Authorization", user).contentType(MediaType.APPLICATION_JSON).content(promotion))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/users/promote").header("Authorization", demo).contentType(MediaType.APPLICATION_JSON).content(promotion))
        .andExpect(status().isForbidden());
    for (String reserved : new String[] {"admin", "demo"}) {
      mvc.perform(post("/api/users/promote").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
          .content(json.writeValueAsString(java.util.Map.of("username", reserved))))
          .andExpect(status().isForbidden());
    }
    mvc.perform(post("/api/users/promote").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
        .content("{\"username\":\"missing-user\"}")).andExpect(status().isNotFound());
    for (int attempt = 0; attempt < 2; attempt++) {
      mvc.perform(post("/api/users/promote").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON).content(promotion))
          .andExpect(status().isNoContent());
    }
    mvc.perform(get("/api/users").header("Authorization", user)).andExpect(status().isOk());
    mvc.perform(get("/api/account").header("Authorization", user))
        .andExpect(jsonPath("$.role").value("ADMIN"))
        .andExpect(jsonPath("$.passwordChangeAllowed").value(true));
  }

  @Test
  void allAccountRolesShareManagerialOperations() throws Exception {
    String admin = login("admin", "admin");
    String demo = login("demo", "demo");
    mvc.perform(post("/api/users").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
        .content("{\"username\":\"managerial-user\",\"password\":\"initial-password\"}"))
        .andExpect(status().isCreated());
    String user = login("managerial-user", "initial-password");
    mvc.perform(post("/api/connections").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
        .content("{\"id\":\"shared-store\",\"platform\":\"fake-ecommerce\"}"))
        .andExpect(status().isCreated());
    mvc.perform(post("/integrations/shared-store/webhooks").header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
        .content("{\"eventId\":\"shared-sale\",\"type\":\"SALE\",\"saleReference\":\"SHARED-1\",\"saleAmount\":100,\"expectedAmount\":90}"))
        .andExpect(status().isNoContent());
    String expected = mvc.perform(get("/api/operations").header("Authorization", admin))
        .andExpect(status().isOk()).andExpect(jsonPath("$[0].saleReference").value("SHARED-1"))
        .andReturn().getResponse().getContentAsString();
    for (String bearer : new String[] {demo, user}) {
      mvc.perform(get("/api/operations").header("Authorization", bearer))
          .andExpect(status().isOk()).andExpect(content().json(expected));
    }
    mvc.perform(post("/api/connections").header("Authorization", demo).contentType(MediaType.APPLICATION_JSON)
        .content("{\"id\":\"viewer-store\",\"platform\":\"fake-ecommerce\"}"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/operations")).andExpect(status().isUnauthorized());
  }

}
