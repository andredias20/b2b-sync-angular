package com.b2bsync.backend.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "connections", uniqueConstraints = @UniqueConstraint(columnNames = {"id"}))
public class Connection {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long pk;

  @Column(name = "id", nullable = false)
  public String id;

  @Column(nullable = false)
  public String platform;

  @Column(name = "owner_id", nullable = false)
  public String ownerId;

  protected Connection() {}

  public Connection(String id, String platform, String ownerId) {
    this.id = id;
    this.platform = platform;
    this.ownerId = ownerId;
  }
}
