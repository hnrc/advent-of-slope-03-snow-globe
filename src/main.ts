import './xmas';

// The page starts here. The 3D scene is a separate chunk, so the badge appears at once and the scene loads next to it.
void import('./app').catch((error: unknown) => {
  const loading = document.querySelector('#loading');
  if (loading) loading.textContent = 'Could not start the snow globe (does your browser support WebGL?)';
  console.error(error);
});
