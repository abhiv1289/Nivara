import sodium from "libsodium-wrappers-sumo";

let initialized = false;

export async function initializedCrypto(){
    if(!initialized){
        await sodium.ready;
        initialized = true;
    }
    return sodium;
}

//center place for providing libsodium wrappers for calling functions;