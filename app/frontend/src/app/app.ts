import { Component, inject } from '@angular/core';
import { OperationsService } from './operations';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly page = inject(OperationsService).read();
  protected readonly labels = { PENDING: 'Pendente', MATCHED: 'Conciliada', DIVERGENT: 'Divergente' };
  protected readonly money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
}
