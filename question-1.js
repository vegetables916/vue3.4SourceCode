const person = {
    name: "jw",
    aliasName() {
        return this.name + "handsome";
    }
};

let proxyPerson = new Proxy(person,{
    get(target,key,recevier) {
        console.log(key);
        // return target[key];
        return Reflect.get(target,key,recevier);
    },
    set(target,key,value,recevier) {

    }
})

console.log(proxyPerson.aliasName());