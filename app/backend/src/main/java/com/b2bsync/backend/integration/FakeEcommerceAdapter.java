package com.b2bsync.backend.integration;

import com.b2bsync.backend.domain.*;
import com.b2bsync.backend.repo.OperationRepo;
import java.math.BigDecimal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class FakeEcommerceAdapter {
  public static final String PLATFORM = "fake-ecommerce";

  public record Event(
      String eventId,
      String type,
      String saleReference,
      BigDecimal saleAmount,
      BigDecimal expectedAmount,
      BigDecimal receivedAmount) {}

  private final OperationRepo operations;

  public FakeEcommerceAdapter(OperationRepo operations) {
    this.operations = operations;
  }

  public void accept(Connection connection, Event event) {
    if (!validId(event.eventId()) || !validId(event.saleReference())) throw invalid();
    var found = operations.findByConnectionIdAndSaleReference(connection.id, event.saleReference());
    if ("SALE".equals(event.type())) {
      if (!validAmount(event.saleAmount()) || !validAmount(event.expectedAmount())) throw invalid();
      if (found.isPresent()) {
        var previous = found.get();
        if (event.eventId().equals(previous.saleEventId)
            && previous.saleAmount.compareTo(event.saleAmount()) == 0
            && previous.expectedAmount.compareTo(event.expectedAmount()) == 0) return;
        throw invalid();
      }
      requireNewId(connection.id, event.eventId());
      var sale =
          new Operation(
              connection.id,
              connection.platform,
              event.saleReference(),
              event.saleAmount(),
              event.expectedAmount());
      sale.saleEventId = event.eventId();
      operations.save(sale);
    } else if ("PAYOUT".equals(event.type())
        && validAmount(event.receivedAmount())
        && found.isPresent()) {
      var sale = found.get();
      if (sale.receivedAmount != null) {
        if (event.eventId().equals(sale.payoutEventId)
            && sale.receivedAmount.compareTo(event.receivedAmount()) == 0) return;
        throw invalid();
      }
      requireNewId(connection.id, event.eventId());
      sale.receivedAmount = event.receivedAmount();
      sale.payoutEventId = event.eventId();
    } else {
      throw invalid();
    }
  }

  private void requireNewId(String connection, String id) {
    if (operations.eventExists(connection, id)) throw invalid();
  }

  private static boolean validId(String id) {
    return id != null && !id.isBlank() && id.length() <= 255;
  }

  private static boolean validAmount(BigDecimal amount) {
    return amount != null
        && amount.signum() >= 0
        && amount.stripTrailingZeros().scale() <= 2
        && amount.compareTo(new BigDecimal("100000000000000000")) < 0;
  }

  private static ResponseStatusException invalid() {
    return new ResponseStatusException(HttpStatus.BAD_REQUEST);
  }
}
