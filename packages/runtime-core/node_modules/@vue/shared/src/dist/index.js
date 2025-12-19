"use strict";
exports.__esModule = true;
exports.isFunction = exports.isObject = void 0;
function isObject(value) {
    return typeof value === 'object' && value !== null;
}
exports.isObject = isObject;
function isFunction(value) {
    return typeof value === "function";
}
exports.isFunction = isFunction;
