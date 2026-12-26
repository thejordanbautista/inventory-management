const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const output = path.resolve(process.argv[2] || 'dist/More-Than-Jordans.html');
const result = esbuild.buildSync({
  absWorkingDir: __dirname,
  resolveExtensions: ['.web.js', '.js', '.jsx', '.json'],
  entryPoints: ['index.jsx'],
  bundle: true,
  minify: true,
  write: false,
  loader: {'.js': 'jsx', '.png': 'dataurl', '.csv': 'text'},
  alias: {
    'react-native': './native.js',
    '@react-native-async-storage/async-storage': './memory.js',
  },
  define: {'process.env.NODE_ENV': '"production"', __DEV__: 'false'},
});
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
fs.mkdirSync(path.dirname(output), {recursive: true});
fs.writeFileSync(
  output,
  template.replace('<!-- bundle -->', () => '<script>' + script + '</script>'),
);
console.log(output);
