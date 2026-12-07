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
  public void run(ApplicationArguments args) {
    if (!accounts.existsById("Admin")) {
      accounts.saveAndFlush(new Account("Admin", passwords.encode("Admin"), "demo-user"));
    }
  }
}
