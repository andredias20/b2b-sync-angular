package com.b2bsync.backend.auth;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtFilter extends OncePerRequestFilter {
  private final JwtParser parser;
  private final com.b2bsync.backend.repo.AccountRepo accounts;

  public JwtFilter(@Value("${auth.jwt.secret}") String secret, com.b2bsync.backend.repo.AccountRepo accounts) {
    this.accounts = accounts;
    parser =
        Jwts.parser()
            .verifyWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)))
            .build();
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    return "POST".equals(request.getMethod()) && (request.getContextPath() + "/auth/login").equals(request.getRequestURI());
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String authorization = request.getHeader("Authorization");
    if (authorization == null || !authorization.startsWith("Bearer ")) {
      response.setStatus(401);
      return;
    }
    try {
      var token = parser.parseSignedClaims(authorization.substring(7));
      var claims = token.getPayload();
      if (!"HS256".equals(token.getHeader().getAlgorithm())
          || claims.getExpiration() == null
          || claims.getSubject() == null
          || claims.getSubject().isBlank()) {
        response.setStatus(401);
        return;
      }
      var account = accounts.findByUserId(claims.getSubject());
      if (account.isPresent() && "VIEWER".equals(account.get().role)
          && !"GET".equals(request.getMethod()) && !"HEAD".equals(request.getMethod())) {
        response.setStatus(403);
        return;
      }
      request.setAttribute("userId", claims.getSubject());
    } catch (JwtException | IllegalArgumentException invalidToken) {
      response.setStatus(401);
      return;
    }
    chain.doFilter(request, response);
  }
}
