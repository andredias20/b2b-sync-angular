const base = process.env.BACKEND_URL ?? 'http://localhost:8080';
const token = process.env.TOKEN;
if (!token) throw new Error('Defina TOKEN com o JWT emitido pelo token-issuer');
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const connection = await fetch(`${base}/api/connections`, { method: 'POST', headers, body: JSON.stringify({ id: 'demo', platform: 'fake-ecommerce' }) });
if (!connection.ok && connection.status !== 409) throw new Error(`Cadastro falhou: HTTP ${connection.status} ${await connection.text()}`);
const saleReference = 'DEMO-1001';
for (const event of [
  { eventId: 'demo-sale-1001', type: 'SALE', saleReference, saleAmount: 100, expectedAmount: 90 },
  { eventId: 'demo-payout-1001', type: 'PAYOUT', saleReference, receivedAmount: 90 },
]) {
  const response = await fetch(`${process.env.WEBHOOK_URL ?? base}/integrations/demo/webhooks`, { method: 'POST', headers, body: JSON.stringify(event) });
  if (response.status !== 204) throw new Error(`Evento ${event.type} falhou: HTTP ${response.status} ${await response.text()}`);
  console.log(`${event.type} enviado (${response.status})`);
}
