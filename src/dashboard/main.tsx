import { render } from 'preact';
import { initTheme } from '../shared/theme';
import { Dashboard } from './Dashboard';

initTheme();
render(<Dashboard />, document.getElementById('app')!);
