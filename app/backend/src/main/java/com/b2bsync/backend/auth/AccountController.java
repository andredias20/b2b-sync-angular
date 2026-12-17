package com.b2bsync.backend.auth;

import com.b2bsync.backend.domain.Account;
import com.b2bsync.backend.repo.AccountRepo;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class AccountController {
  private final AccountRepo accounts;
  private final PasswordEncoder passwords;
  @jakarta.persistence.PersistenceContext
  private jakarta.persistence.EntityManager entities;

  public AccountController(AccountRepo accounts, PasswordEncoder passwords) {
    this.accounts = accounts;
    this.passwords = passwords;
  }

  record Profile(String username, String role, boolean passwordChangeAllowed) {}
  record CreateUser(String username, String password) {}
  record PromoteUser(String username) {}
  record ChangePassword(String currentPassword, String newPassword) {}

  private Account account(String userId) {
    return accounts.findByUserId(userId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN));
  }

  @GetMapping("/api/account")
  Profile profile(@RequestAttribute String userId) {
    var account = account(userId);
    return new Profile(account.username, account.role, !account.passwordLocked);
  }

  private void requireAdmin(String userId) {
    if (!"ADMIN".equals(account(userId).role)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
  }

  @GetMapping("/api/users")
  java.util.List<Profile> list(@RequestAttribute String userId) {
    requireAdmin(userId);
    return accounts.findAll(org.springframework.data.domain.Sort.by("username")).stream()
        .map(value -> new Profile(value.username, value.role, !value.passwordLocked)).toList();
  }

  @org.springframework.transaction.annotation.Transactional
  @PostMapping("/api/users/promote")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void promote(@RequestAttribute String userId, @RequestBody PromoteUser body) {
    requireAdmin(userId);
    if (body.username() == null || body.username().length() > 100)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    var target = accounts.findById(body.username())
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    if (target.passwordLocked) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    if (!"USER".equals(target.role) && !"ADMIN".equals(target.role))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    target.role = "ADMIN";
    accounts.saveAndFlush(target);
  }

  @org.springframework.transaction.annotation.Transactional
  @PostMapping("/api/users")
  @ResponseStatus(HttpStatus.CREATED)
  void create(@RequestAttribute String userId, @RequestBody CreateUser body) {
    requireAdmin(userId);
    if (body.username() == null || !body.username().matches("[a-zA-Z0-9._-]{3,100}")
        || "admin".equalsIgnoreCase(body.username()) || "demo".equalsIgnoreCase(body.username())
        || !validPassword(body.password())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    try {
      if (accounts.existsById(body.username())) throw new ResponseStatusException(HttpStatus.CONFLICT);
      entities.persist(new Account(body.username(), passwords.encode(body.password()), UUID.randomUUID().toString()));
      entities.flush();
    } catch (jakarta.persistence.PersistenceException | DataIntegrityViolationException conflict) {
      throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
  }

  @PostMapping("/api/account/password")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void changePassword(@RequestAttribute String userId, @RequestBody ChangePassword body) {
    var account = account(userId);
    if (account.passwordLocked) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    if (!validPassword(body.newPassword()) || body.currentPassword() == null
        || body.currentPassword().getBytes(StandardCharsets.UTF_8).length > 72
        || !passwords.matches(body.currentPassword(), account.passwordHash))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    account.passwordHash = passwords.encode(body.newPassword());
    accounts.saveAndFlush(account);
  }

  private boolean validPassword(String value) {
    if (value == null) return false;
    int length = value.getBytes(StandardCharsets.UTF_8).length;
    return length >= 8 && length <= 72;
  }
}
