import { IconMoon, IconSun } from './icons';
import { useTheme, type Theme } from './theme';

const OPTIONS: { value: Theme; label: string; Icon: typeof IconSun }[] = [
  { value: 'light', label: 'Light', Icon: IconSun },
  { value: 'dark', label: 'Dark', Icon: IconMoon },
];

// Segmented control: light / dark.
export function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <div class="theme-switch" role="radiogroup" aria-label="Appearance">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
          class={theme === value ? 'active' : ''}
          onClick={() => setTheme(value)}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}

// Both logo variants are rendered; CSS shows the one matching the theme, so
// it switches together with the colors.
export function Logo({ src, darkSrc }: { src: string; darkSrc: string }) {
  return (
    <>
      <img class="logo logo-light" src={src} alt="Job Tracker" />
      <img class="logo logo-dark" src={darkSrc} alt="Job Tracker" />
    </>
  );
}
