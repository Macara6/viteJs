

//// route de base API server 
//export const API_BASE = 'https://pos.bilatech.org/' // mode production 
 // mode developpement 

const debug = false;

export let API_BASE = '';

if (debug === false) {
    API_BASE = 'https://pos.bilatech.org/';
} else {
    API_BASE = 'http://127.0.0.1:8000/';
}





