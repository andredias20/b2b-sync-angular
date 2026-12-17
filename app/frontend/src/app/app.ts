import { afterNextRender, Component, inject, signal } from '@angular/core';
import { OperationsService } from './operations';

type Theme = 'system' | 'light' | 'dark';
@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly page = inject(OperationsService).read();
  protected readonly labels = { PENDING: 'Pendente', MATCHED: 'Conciliada', DIVERGENT: 'Divergente' };
  protected readonly money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  protected view: 'operations' | 'account' | 'users' = this.page.usersView && this.page.account?.role === 'ADMIN' ? 'users' : this.page.accountView ? 'account' : 'operations';
  protected notificationVisible = Boolean(this.page.accountResult);
  protected promotionCandidate = '';
  protected readonly users = signal(this.page.users);
  protected readonly creationPending = signal(false);
  protected readonly creationResult = signal<string | undefined>(undefined);
  protected readonly accountMessages: Record<string, string> = {
    session: 'Sua sessão expirou ou o formulário ficou desatualizado. Entre novamente para continuar.',
    promoted: 'Usuário promovido a administrador com sucesso.',
    missing: 'O usuário selecionado não foi encontrado. Atualize a lista.',
    created: 'Usuário criado com sucesso. Informe a senha inicial ao usuário por um canal seguro.',
    duplicate: 'Esse nome de usuário já existe.',
    forbidden: 'Sua conta não tem permissão para realizar esta alteração.',
    invalid: 'Confira os campos, a senha atual e a confirmação. A nova senha deve ter de 8 a 72 bytes.',
    unavailable: 'Não foi possível concluir. Tente novamente.'
  };
  protected theme: Theme = 'system';
  protected search = '';
  protected status = '';
  protected platform = '';
  protected connection = '';
  protected searchOpen = false;
  protected filtersOpen = false;
  protected get activeFilterCount() { return [this.status, this.platform, this.connection].filter(Boolean).length; }
  protected get platforms() { return [...new Set(this.page.operations.map(op => op.platform))].sort(); }
  protected get connections() { return [...new Set(this.page.operations.map(op => op.connectionId))].sort(); }
  protected clearFilters() { this.search = ''; this.status = ''; this.platform = ''; this.connection = ''; }
  protected showPassword = false;
  protected submitting = false;
  protected menuOpen = false;
  protected get authenticated() { return this.page.state === 'ready' || this.page.state === 'error'; }
  protected get filteredOperations() {
    const query = this.search.trim().toLocaleLowerCase('pt-BR');
    return this.page.operations.filter(op => (!this.status || op.status === this.status) &&
      (!this.platform || op.platform === this.platform) && (!this.connection || op.connectionId === this.connection) &&
      `${op.platform} ${op.connectionId} ${op.saleReference}`.toLocaleLowerCase('pt-BR').includes(query));
  }
  protected get expectedTotal() { return this.page.operations.reduce((sum, op) => sum + op.expectedAmount, 0); }
  protected get receivedTotal() { return this.page.operations.reduce((sum, op) => sum + (op.receivedAmount ?? 0), 0); }
  protected get divergentCount() { return this.page.operations.filter(op => op.status === 'DIVERGENT').length; }
  constructor() {
    afterNextRender(() => {
      try {
        const saved = localStorage.getItem('b2b-theme');
        if (saved === 'light' || saved === 'dark' || saved === 'system') this.theme = saved;
      } catch { /* A preferência funciona mesmo sem armazenamento. */ }
      this.applyTheme();
    });
  }
  protected openCreation(dialog: HTMLDialogElement, form: HTMLFormElement) {
    form.reset();
    this.creationResult.set(undefined);
    dialog.showModal();
  }
  protected async createUser(event: Event, form: HTMLFormElement) {
    event.preventDefault();
    if (this.creationPending() || this.creationResult() === 'created') return;
    this.creationPending.set(true);
    this.creationResult.set(undefined);
    const fields = new FormData(form);
    const username = String(fields.get('username') ?? '');
    try {
      const response = await fetch('/account/users', {
        method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(10000),
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ username, password: String(fields.get('password') ?? ''), csrf: this.page.csrf ?? '' })
      });
      const reply = await response.json() as { result?: string };
      if (response.status === 201 && reply.result === 'created') {
        this.creationResult.set('created');
        this.users.update(users => users ? [...users, { username, role: 'USER', passwordChangeAllowed: true }]
          .sort((a, b) => a.username.localeCompare(b.username)) : users);
        form.reset();
      } else {
        this.creationResult.set(response.status === 401 || (response.status === 403 && reply.result === 'session')
          ? 'session' : ['duplicate', 'invalid', 'forbidden', 'unavailable'].includes(reply.result ?? '') ? reply.result : 'unavailable');
      }
    } catch { this.creationResult.set('unavailable'); }
    finally { this.creationPending.set(false); }
  }
  protected selectView(view: 'operations' | 'account' | 'users') { this.view = view; this.menuOpen = false; }
  protected toggleTheme() {
    const dark = this.theme === 'dark' || (this.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    this.setTheme(dark ? 'light' : 'dark');
  }
  protected setTheme(value: string) {
    if (value !== 'system' && value !== 'light' && value !== 'dark') return;
    this.theme = value;
    this.applyTheme();
    try { localStorage.setItem('b2b-theme', value); } catch { /* Preferência apenas nesta visita. */ }
  }
  private applyTheme() { document.documentElement.dataset['theme'] = this.theme; }
}
