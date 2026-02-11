import { GoogleGenAI } from '@google/genai';
import readlineSync from 'readline-sync';
import 'dotenv/config';
import { exec } from 'child_process';   //Lets Node.js run terminal commands (mkdir, touch, etc.)
import{ promisify } from 'util';
import os from 'os';    //Detects user OS (Windows / Mac / Linux).

const platform = os.platform();

const asyncExecute = promisify(exec);

const History = [];

const ai=new GoogleGenAI({
    apiKey: process.env.GOOGLE_GENAI_API_KEY,
});

// tool create karte hai,jo kisi bhi terminal/shell ko execute kar sakte hai
async function executeCommand({ command }) {
    try{
        const {stdout, stderr} = await asyncExecute(command);

        if(stderr && stderr.trim() !== ""){
            return `Warning:\n${stderr}\nOutput:\n${stdout}`;
        }
        
        return `Success: ${stdout} || Task executed completely`;
    }
    catch(error){
        return `Error: ${error.message}`;
    }
}

const executeCommandDeclaration = {
    name: "executeCommand",
    description:'execute a single terminal/shell command, A command can be to create a folder, file, write on a file, edit the file or delete the file',
    parameters: {
        type: 'object',
        properties: {
            command: {
                type: 'string',
                description: 'It will be a single terminal/shell command. Ex: "mkdir calculator"',
            },
        },
        required: ['command'],
    }
}

const availableTools={      
    executeCommand
};

async function runAgent(userProblem){
    History.push({      
        role:'user',
        parts:[{text:userProblem}]
    });

    while(true){
        const response=await ai.models.generateContent({
            model: 'gemini-2.0-flash' ,
            contents: History,
            config: {
                systemInstruction:`you are a website builder expert. You have to create the frontend of the website by analyzing the user input . You have access of tool, which can run or execute any shell or terminal command. Current user operating system is: ${platform} . Give command to the user according to its operating system support. 
                <--What is you job -->
                1. analyse the user query to see what type of website user wants to build.
                2. give them command one by one .
                3. Use available tool to executeCommand

                //  Now you can give them command in following below
                1:  First create a folder , Ex: mkdir "calculator"
                2: Inside the folder , create index.html, Ex: touch         "calculator/index.html"
                3: then create style.css  , same as above
                4: then create script.js
                5: then write a code in html file
                
                You have to provide the terminal or shell command to user ,they will directly execute it. 
                `,

                tools: [{
                    functionDeclarations: [executeCommandDeclaration]
                }],
            },
        });

        if(response.functionCalls && response.functionCalls.length > 0) {
            //console.log(response.functionCalls[0]);
            const {name,args} = response.functionCalls[0];     
            const funCall = availableTools[name];        
            const result= await funCall(args);      
            const functionResponsePart = {
                name: name,     
                response: {
                    result: result,
                },
            };

            //Save the Function Call -> This lets the model remember what it did.
            History.push({
                role:'model',
                parts:[{
                    functionCall: response.functionCalls[0],
                }]
            })

            //Send Function Result Back to Model (User Role)
            History.push({
                role:'user',
                parts:[{
                    functionResponse: functionResponsePart,
                }]
            });

        }
        //This runs ONLY IF the model did NOT call any function.
        else{
            History.push({
                role:'model',      
                parts:[{text:response.text}]  
            });
            console.log(response.text);
            break; // jab final output mil jaye to loop se bahar aa jao. 
        }
    }
}

async function main(){         
    while (true) {
        console.log("I am a cursor: let's create a website")
        const userProblem = readlineSync.question('Ask me anything --> ');

        if (userProblem.toLowerCase() === 'exit') {
            console.log('Bye 👋');
            process.exit(0);
        }

        await runAgent(userProblem);    //Calls your AI agent . Agent may: reply normally or call a function
    }
}

main();

