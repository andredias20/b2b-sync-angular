package com.b2bsync.backend.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "accounts")
public class Account {
  @Id
  @Column(nullable = false, length = 128)
  public String username;

  @Column(nullable = false)
  public String passwordHash;

  @Column(nullable = false, unique = true)
  public String userId;

  @Column(nullable = false, columnDefinition = "varchar(16) default 'USER'")
  public String role = "USER";

  @Column(nullable = false, columnDefinition = "boolean default false")
  public boolean passwordLocked = false;

  protected Account() {}

  public Account(String username, String passwordHash, String userId) {
    this.username = username;
    this.passwordHash = passwordHash;
    this.userId = userId;
  }
}
