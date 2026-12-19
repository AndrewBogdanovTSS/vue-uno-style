import 'virtual:uno.css'
import './style.css'
import { createApp } from 'vue'
import { createVUnoStyle } from 'vue-uno-style'
import App from './App.vue'
import { breakpoints, properties } from '../vue-uno-style.properties.ts'

createApp(App)
  .directive('uno-style', createVUnoStyle({ properties, breakpoints }))
  .mount('#app')
