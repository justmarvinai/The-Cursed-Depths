import './ui/base.css';

const params = new URLSearchParams(location.search);
if (__DEV_TOOLS__ && params.has('view')) void import('./app/viewer.ts').then((m) => m.startViewer(params));
else if (__DEV_TOOLS__ && params.has('room')) void import('./app/viewer.ts').then((m) => m.startRoomViewer(params));
else if (__DEV_TOOLS__ && params.has('anim'))
  void import('./app/animationViewer.ts').then((m) => m.startAnimationViewer(params));
