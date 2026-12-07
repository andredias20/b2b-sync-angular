package com.b2bsync.backend.api;

import com.b2bsync.backend.domain.*;
import com.b2bsync.backend.integration.FakeEcommerceAdapter;
import com.b2bsync.backend.repo.*;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ApiController {
  private final ConnectionRepo connections;
  private final OperationRepo operations;
  private final FakeEcommerceAdapter adapter;

  public ApiController(
      ConnectionRepo connections, OperationRepo operations, FakeEcommerceAdapter adapter) {
    this.connections = connections;
    this.operations = operations;
    this.adapter = adapter;
  }

  record CreateConnection(String id, String platform) {}

  record View(
      String connectionId,
      String platform,
      String saleReference,
      BigDecimal saleAmount,
      BigDecimal expectedAmount,
      BigDecimal receivedAmount,
      String status) {}

  @PostMapping("/api/connections")
  @ResponseStatus(HttpStatus.CREATED)
  void create(@RequestBody CreateConnection body, @RequestAttribute String userId) {
    if (body.id() == null
        || !body.id().matches("[A-Za-z0-9_-]{1,128}")
        || !FakeEcommerceAdapter.PLATFORM.equals(body.platform()))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    try {
      connections.saveAndFlush(new Connection(body.id(), body.platform(), userId));
    } catch (DataIntegrityViolationException duplicate) {
      throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
  }

  @GetMapping("/api/operations")
  List<View> list(@RequestAttribute String userId) {
    var ids = connections.findByOwnerId(userId).stream().map(connection -> connection.id).toList();
    return operations.findAllByConnectionIdIn(ids).stream()
        .map(
            op ->
                new View(
                    op.connectionId,
                    op.platform,
                    op.saleReference,
                    op.saleAmount,
                    op.expectedAmount,
                    op.receivedAmount,
                    op.status()))
        .toList();
  }

  @Transactional
  @PostMapping("/integrations/{connectionId}/webhooks")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void webhook(
      @PathVariable String connectionId,
      @RequestBody FakeEcommerceAdapter.Event event,
      @RequestAttribute String userId) {
    var connection =
        connections
            .findByIdAndOwnerId(connectionId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    adapter.accept(connection, event);
  }
}
