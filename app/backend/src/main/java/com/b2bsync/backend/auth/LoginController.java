package com.b2bsync.backend.auth;

import com.b2bsync.backend.repo.AccountRepo;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class LoginController {
  private final AccountRepo accounts;
  private final PasswordEncoder passwords;
  private final SecretKey key;
  private final long tokenTtl;
  private final String dummyHash;

  public LoginController(
      AccountRepo accounts,
      PasswordEncoder passwords,
      @Value("${auth.jwt.secret}") String secret,
      @Value("${auth.token-ttl-seconds}") long tokenTtl) {
    if (tokenTtl < 1 || tokenTtl > 86400) {
      throw new IllegalArgumentException("AUTH_TOKEN_TTL_SECONDS must be between 1 and 86400");
    }
    this.accounts = accounts;
    this.passwords = passwords;
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    this.tokenTtl = tokenTtl;
    this.dummyHash = passwords.encode("not-a-valid-account-password");
  }

  record Credentials(String username, String password) {}
  record Token(String accessToken, long expiresIn) {}

  @PostMapping("/auth/login")
  ResponseEntity<Token> login(@RequestBody Credentials credentials) {
    if (credentials.username() == null || credentials.username().isBlank()
        || credentials.username().length() > 128 || credentials.password() == null
        || credentials.password().isEmpty()
        || credentials.password().getBytes(StandardCharsets.UTF_8).length > 72) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    var account = accounts.findById(credentials.username());
    // Perform the same hash comparison for unknown accounts to avoid a cheap timing oracle.
    boolean matches = passwords.matches(
        credentials.password(), account.map(value -> value.passwordHash).orElse(dummyHash));
    if (account.isEmpty() || !matches) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    Instant now = Instant.now();
    String token = Jwts.builder()
        .subject(account.get().userId)
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plusSeconds(tokenTtl)))
        .signWith(key, Jwts.SIG.HS256)
        .compact();
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Token(token, tokenTtl));
  }
}
