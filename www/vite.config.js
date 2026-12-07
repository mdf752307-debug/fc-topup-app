import { defineConfig } from 'vite'

function pageRoutes() {
  return {
    name: 'fc-topup-page-routes',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || '').split('?')[0]

        if (pathname === '/home' || pathname === '/home/') {
          req.url = req.url.replace(pathname, '/index.html')
        } else if (pathname === '/admin' || pathname === '/admin/') {
          req.url = req.url.replace(pathname, '/admin.html')
        }

        next()
      })
    }
  }
}

export default defineConfig({
  plugins: [pageRoutes()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        admin: 'admin.html',
        login: 'login.html',
        addMoney: 'add-money.html',
        bkashPayment: 'bkash-payment.html',
        nagadPayment: 'nagad-payment.html',
        rocketPayment: 'rocket-payment.html',
        upayPayment: 'upay-payment.html',
        payment: 'payment.html',
        myAccount: 'my-account.html',
        myCodes: 'my-codes.html',
        myOrders: 'my-orders.html'
      }
    }
  }
})
