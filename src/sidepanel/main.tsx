import { render } from 'preact';
import { initTheme } from '../shared/theme';
import { SidePanel } from './SidePanel';

initTheme();
render(<SidePanel />, document.getElementById('app')!);
