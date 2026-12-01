import { IconCoffee } from './icons';

const KOFI_URL = 'https://ko-fi.com/tiesdigital';

// Small donation note shown at the bottom of the side panel and dashboard.
export function SupportFooter() {
  return (
    <footer class="support">
      Job Tracker is free and made by TIES. If it helps your job search, you can{' '}
      <a href={KOFI_URL} target="_blank" rel="noreferrer">
        <IconCoffee class="support-icon" />
        buy me a coffee
      </a>
      .
    </footer>
  );
}
