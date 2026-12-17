package com.b2bsync.backend.auth;

import com.b2bsync.backend.domain.Account;
import com.b2bsync.backend.repo.AccountRepo;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Public demonstration credentials. Never enable the demo profile in production. */
@Component
@Profile("demo")
public class DemoAccountSeed implements ApplicationRunner {
  private final AccountRepo accounts;
  private final PasswordEncoder passwords;

  public DemoAccountSeed(AccountRepo accounts, PasswordEncoder passwords) {
    this.accounts = accounts;
    this.passwords = passwords;
  }

  @Override
  @org.springframework.transaction.annotation.Transactional
  public void run(ApplicationArguments args) {
    if (!accounts.existsById("admin") && accounts.existsById("Admin")) {
      var legacy = accounts.findById("Admin").orElseThrow();
      String userId = legacy.userId;
      accounts.delete(legacy);
      accounts.flush();
      accounts.saveAndFlush(new Account("admin", passwords.encode("admin"), userId));
    }
    seed("admin", "admin", "demo-user", "ADMIN");
    seed("demo", "demo", "demo-viewer", "VIEWER");
  }

  private void seed(String username, String password, String userId, String role) {
    var account = accounts.findById(username)
        .orElseGet(() -> new Account(username, passwords.encode(password), userId));
    account.role = role;
    account.passwordLocked = true;
    accounts.saveAndFlush(account);
  }
}
