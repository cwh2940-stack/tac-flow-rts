import {existsSync,copyFileSync} from 'node:fs';
if(existsSync('.env.local'))console.log('.env.local이 이미 있어요. 기존 파일을 그대로 보관했습니다.');
else{copyFileSync('.env.example','.env.local');console.log('.env.local을 만들었어요. OPENAI_API_KEY= 오른쪽의 PASTE_YOUR_KEY_HERE를 내 키로 바꾸고 저장하세요.');}
