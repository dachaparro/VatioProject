import { Component, input } from '@angular/core';

/** Marca de Vatio: un medidor de aguja con la aguja en ámbar. */
@Component({
  selector: 'app-logo',
  template: `
    <svg [attr.width]="tamano()" [attr.height]="tamano()" viewBox="0 0 64 64" role="img" aria-label="Vatio">
      <rect width="64" height="64" rx="15" fill="#2346D3" />
      <path d="M14 40 A18 18 0 0 1 50 40" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" />
      <path d="M32 40 L43.5 24.5" stroke="#F5A300" stroke-width="5" stroke-linecap="round" />
      <circle cx="32" cy="40" r="5" fill="#fff" />
      <rect x="22" y="49" width="20" height="4" rx="2" fill="#fff" opacity="0.55" />
    </svg>
  `,
  styles: `:host { display: inline-block; line-height: 0; }`,
})
export class LogoComponent {
  readonly tamano = input(48);
}
