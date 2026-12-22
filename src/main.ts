import './ui/base.css';

const params = new URLSearchParams(location.search);
if (__DEV_TOOLS__ && params.has('view')) void import('./app/viewer.ts').then((m) => m.startViewer(params));
