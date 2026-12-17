const assert=require('node:assert/strict');const {validator,inspect,frames}=require('./logic');
const schema={type:'object',properties:{age:{type:'integer'}},required:['age'],additionalProperties:false};const check=validator(schema);
assert.equal(inspect('{"age":25}',check).valid,true);
assert.equal(inspect('{"age":"25"}',check).valid,false);
assert.equal(inspect('{xx}',check).valid,false);
let chunks=[];let rest=frames('data: {"a":1}\n\ndata: {"b":',s=>chunks.push(s));frames(rest+'2}\n\n',s=>chunks.push(s));assert.equal(chunks.length,2);
console.log('PASS: valid JSON, invalid structure, malformed JSON, streamed frame parser');
