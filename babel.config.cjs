// Solo lo usa Jest (Vite compila con su propio plugin de React).
module.exports = {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }], ['@babel/preset-react', { runtime: 'automatic' }]],
};
