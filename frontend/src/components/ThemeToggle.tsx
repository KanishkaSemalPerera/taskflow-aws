import { useTheme } from '../hooks/useTheme';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="btn btn-quiet"
      onClick={toggleTheme}
      aria-label={`Switch to ${next} mode`}
    >
      {next === 'dark' ? '🌙 Dark' : '☀️ Light'}
    </button>
  );
}
