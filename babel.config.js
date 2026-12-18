// Babel config so Jest can transform ES module + JSX syntax in the Nerdpack.
// The New Relic CLI uses its own build pipeline at serve/publish time; this
// config only affects local `npm test`.
module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
  ],
};
