import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { OperationsPage, OperationsService } from './operations';

async function render(page: OperationsPage) {
  await TestBed.configureTestingModule({
    imports: [App],
    providers: [{ provide: OperationsService, useValue: { read: () => page } }]
  }).compileComponents();
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('Experiência da aplicação', () => {
  it('apresenta login sem cadastro público e permite revelar a senha', async () => {
    const fixture = await render({ state: 'guest', operations: [], csrf: 'test-csrf' });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toContain('Acesse sua conta');
    expect(root.textContent).toContain('Entre em contato com o administrador');
    expect(root.querySelector('nav')).toBeNull();
    const password = root.querySelector<HTMLInputElement>('#password')!;
    expect(password.type).toBe('password');
    root.querySelector<HTMLButtonElement>('.password-toggle')!.click();
    fixture.detectChanges();
    expect(password.type).toBe('text');
    expect(root.querySelector<HTMLInputElement>('[name="csrf"]')?.value).toBe('test-csrf');
  });

  it('combina filtros sem alterar o resumo e permite acessar preferências', async () => {
    const fixture = await render({ state: 'ready', operations: [
      { connectionId: 'a', platform: 'Loja', saleReference: 'VENDA-1', saleAmount: 100, expectedAmount: 90, receivedAmount: null, status: 'PENDING' },
      { connectionId: 'a', platform: 'Loja', saleReference: 'VENDA-2', saleAmount: 200, expectedAmount: 180, receivedAmount: 180, status: 'MATCHED' }
    ] });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector<HTMLElement>('#search-panel')!.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>('#filters-panel')!.hidden).toBe(true);
    root.querySelector<HTMLButtonElement>('#search-toggle')!.click();
    root.querySelector<HTMLButtonElement>('#filters-toggle')!.click();
    fixture.detectChanges();
    expect(root.querySelector('#filters-toggle')?.getAttribute('aria-expanded')).toBe('true');
    const search = root.querySelector<HTMLInputElement>('#search')!;
    search.value = 'VENDA-2';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(1);
    const status = root.querySelector<HTMLSelectElement>('#status')!;
    status.value = 'PENDING';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.textContent).toContain('Nenhuma operação encontrada');
    expect(root.querySelector('.metric strong')?.textContent).toBe('2');
    root.querySelector<HTMLButtonElement>('#filters-toggle')!.click();
    fixture.detectChanges();
    expect(root.querySelector<HTMLElement>('#filters-panel')!.hidden).toBe(true);
    expect(root.querySelector('#filters-toggle')?.textContent).toContain('1 ativos');
    expect(root.textContent).toContain('Nenhuma operação encontrada');
    root.querySelector<HTMLButtonElement>('.filter-toolbar button:last-child')!.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('tbody tr').length).toBe(2);

    root.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
    fixture.detectChanges();
    expect(root.querySelector('h1')?.textContent).toContain('Minha conta');
    expect(root.querySelector('#account-theme')).toBeTruthy();
  });

  it('não apresenta indicadores como zero em falha de consulta', async () => {
    const fixture = await render({ state: 'error', operations: [] });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível');
    expect(root.querySelector('.metrics')).toBeNull();
  });
  it('explica o bloqueio das contas predefinidas e restringe criação a ADMIN', async () => {
    const fixture = await render({ state: 'ready', operations: [], accountView: true,
      account: { username: 'demo', role: 'VIEWER', passwordChangeAllowed: false } });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('troca de senha está desabilitada');
    expect(root.querySelector('form[action="/account/password"]')).toBeNull();
    expect(root.querySelector('form[action="/account/users"]')).toBeNull();
  });

  it('permite ao usuário comum alterar a própria senha sem criar usuários', async () => {
    const fixture = await render({ state: 'ready', operations: [], accountView: true,
      account: { username: 'user', role: 'USER', passwordChangeAllowed: true } });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Você pode alterar sua senha');
    expect(root.querySelector('form[action="/account/password"]')).toBeTruthy();
    expect(root.querySelector('form[action="/account/users"]')).toBeNull();
  });

  it('mostra painel administrativo, confirmação dispensável e diálogo antes da promoção', async () => {
    const fixture = await render({ state: 'ready', operations: [], usersView: true, accountResult: 'created',
      account: { username: 'admin', role: 'ADMIN', passwordChangeAllowed: false }, users: [
        { username: 'admin', role: 'ADMIN', passwordChangeAllowed: false },
        { username: 'regular', role: 'USER', passwordChangeAllowed: true },
        { username: 'demo', role: 'VIEWER', passwordChangeAllowed: false }
      ] });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toContain('Usuários');
    expect(root.querySelector('.notification')?.textContent).toContain('Usuário criado com sucesso');
    root.querySelector<HTMLButtonElement>('[aria-label="Fechar notificação"]')!.click();
    fixture.detectChanges();
    expect(root.querySelector('.notification')).toBeNull();
    expect(root.querySelectorAll('.user-list tbody button').length).toBe(1);
    const dialog = root.querySelector<HTMLDialogElement>('dialog[aria-labelledby="promotion-title"]')!;
    let opened = false;
    dialog.showModal = () => { opened = true; };
    root.querySelector<HTMLButtonElement>('.user-list tbody button')!.click();
    fixture.detectChanges();
    expect(opened).toBe(true);
    expect(dialog.textContent).toContain('regular');
    expect(dialog.querySelector<HTMLInputElement>('[name="username"]')?.value).toBe('regular');
    expect(dialog.querySelector('form')?.getAttribute('action')).toBe('/account/promote');
  });

  it('nega painel administrativo a usuário comum mesmo com parâmetro de navegação', async () => {
    const fixture = await render({ state: 'ready', operations: [], usersView: true,
      account: { username: 'regular', role: 'USER', passwordChangeAllowed: true } });
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.user-list')).toBeNull();
    expect(root.querySelector('[action="/account/users"]')).toBeNull();
  });

  it('abre modal, confirma criação no rodapé e atualiza a lista sem manter a senha', async () => {
    const fixture = await render({ state: 'ready', operations: [], usersView: true, csrf: 'csrf-test',
      account: { username: 'admin', role: 'ADMIN', passwordChangeAllowed: false }, users: [] });
    const root = fixture.nativeElement as HTMLElement;
    const dialog = root.querySelector<HTMLDialogElement>('.creation-dialog')!;
    let opened = false;
    dialog.showModal = () => { opened = true; };
    root.querySelector<HTMLButtonElement>('#add-user')!.click();
    expect(opened).toBe(true);
    root.querySelector<HTMLInputElement>('#new-username')!.value = 'created-user';
    const password = root.querySelector<HTMLInputElement>('#initial-password')!;
    password.value = 'initial-password';
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ result: 'created' }), { status: 201 }));
    try {
      root.querySelector<HTMLFormElement>('.creation-dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
      fixture.detectChanges();
      expect(request).toHaveBeenCalledOnce();
      expect(root.querySelector('.creation-feedback.success')?.textContent).toContain('Usuário criado');
      expect(root.querySelector('.user-list')?.textContent).toContain('created-user');
      expect(password.value).toBe('');
    } finally { request.mockRestore(); }
  });

  it('exibe erro de duplicidade no modal e mantém a lista original', async () => {
    const fixture = await render({ state: 'ready', operations: [], usersView: true,
      account: { username: 'admin', role: 'ADMIN', passwordChangeAllowed: false }, users: [] });
    const root = fixture.nativeElement as HTMLElement;
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ result: 'duplicate' }), { status: 409 }));
    try {
      root.querySelector<HTMLFormElement>('.creation-dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
      fixture.detectChanges();
      expect(root.querySelector('.creation-feedback.failure')?.textContent).toContain('Esse nome de usuário já existe');
      expect(root.querySelector('.creation-feedback.success')).toBeNull();
      expect(root.querySelector('.user-list')?.textContent).toContain('Nenhum usuário encontrado');
    } finally { request.mockRestore(); }
  });

});
