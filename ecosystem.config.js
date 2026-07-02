module.exports = {
  apps: [{
    name: 'bingo',
    script: 'server.js',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
