const { TextEncoder, TextDecoder } = require('node:util')

Object.assign(globalThis, { TextEncoder, TextDecoder })
require('@testing-library/jest-dom')
