'use strict';

// Node 25 defines globalThis.localStorage with a getter that throws SecurityError
// when --localstorage-file is omitted, breaking jest-environment-node global copying.
try {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  if (desc && desc.configurable) {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: undefined,
    });
  }
} catch {
  // Ignore if localStorage cannot be redefined
}

module.exports = require('jest-environment-node').TestEnvironment;
