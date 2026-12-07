package com.b2bsync.backend.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(
    name = "operations",
    uniqueConstraints = @UniqueConstraint(columnNames = {"connection_id", "sale_reference"}))
public class Operation {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public String saleEventId;
  public String payoutEventId;

  @Column(name = "connection_id", nullable = false)
  public String connectionId;

  @Column(nullable = false)
  public String platform;

  @Column(name = "sale_reference", nullable = false)
  public String saleReference;

  @Column(nullable = false, precision = 19, scale = 2)
  public BigDecimal saleAmount;

  @Column(nullable = false, precision = 19, scale = 2)
  public BigDecimal expectedAmount;

  @Column(precision = 19, scale = 2)
  public BigDecimal receivedAmount;

  protected Operation() {}

  public Operation(String c, String p, String r, BigDecimal s, BigDecimal e) {
    connectionId = c;
    platform = p;
    saleReference = r;
    saleAmount = s;
    expectedAmount = e;
  }

  public String status() {
    if (receivedAmount == null) return "PENDING";
    return receivedAmount.compareTo(expectedAmount) == 0 ? "MATCHED" : "DIVERGENT";
  }
}
