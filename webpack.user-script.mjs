import path from 'node:path';
import { fileURLToPath } from 'node:url';
import TerserPlugin from 'terser-webpack-plugin';
import webpack from 'webpack';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const sourceDirectory = path.join(currentDirectory, 'renderers', 'webos-src');

export default {
  target: 'browserslist:chrome 120',
  devtool: false,
  entry: path.join(sourceDirectory, 'userScript.js'),
  output: {
    path: path.join(currentDirectory, 'renderers', 'main'),
    filename: 'userScript.js'
  },
  resolve: {
    extensions: ['.mjs', '.cjs', '.js', '.json', '.ts'],
    alias: {
      'core-js-pure': false,
      '@babel/runtime-corejs3': false,
      'regenerator-runtime': false,
      'regenerator-runtime/runtime': false,
      'whatwg-fetch': false,
      [path.join(sourceDirectory, 'spatial-navigation-polyfill.js')]: path.join(
        sourceDirectory,
        'spatial-navigation.modern.js'
      ),
      [path.join(sourceDirectory, 'domrect-polyfill.js')]: false,
      [path.join(sourceDirectory, 'emoji-font.js')]: false,
      [path.join(sourceDirectory, 'emoji-font.css')]: false,
      [path.join(sourceDirectory, 'hooks', 'buffer-limit.js')]: false
    }
  },
  module: {
    rules: [
      {
        test: /\.[mc]?[jt]s$/i,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            cacheDirectory: true,
            babelrc: false,
            configFile: false,
            presets: [
              [
                '@babel/preset-env',
                {
                  targets: 'chrome 120',
                  bugfixes: true,
                  modules: false,
                  useBuiltIns: false
                }
              ]
            ],
            plugins: [
              ['@babel/plugin-transform-typescript', { strictMode: true }]
            ]
          }
        },
        resolve: {
          fullySpecified: false
        }
      },
      {
        test: /\.(png|svg)$/i,
        type: 'asset/inline'
      },
      {
        test: /\.css$/i,
        use: [
          'style-loader',
          { loader: 'css-loader', options: { esModule: false } },
          {
            loader: 'postcss-loader',
            options: {
              postcssOptions: {
                plugins: [['cssnano', { preset: 'default' }]]
              }
            }
          }
        ]
      }
    ]
  },
  optimization: {
    minimize: true,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          format: { comments: false, ascii_only: true },
          compress: { drop_console: false, drop_debugger: true, passes: 3 },
          mangle: true
        },
        extractComments: false
      })
    ]
  },
  performance: { hints: false },
  plugins: [
    new webpack.IgnorePlugin({
      resourceRegExp: /^node:crypto$/,
      contextRegExp: /@vot\.js[/\\]shared/
    })
  ]
};
