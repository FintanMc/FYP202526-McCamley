import { cloneElement, createElement, Suspense, useCallback, useDeferredValue, useEffect, useState } from "react";
import type { Route } from "./+types/home";
import { UIBuilderService } from "../service/UIBuilderService";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "New React Router App" },
    { name: "description", content: "Welcome to React Router!" },
  ];
}

export default function Home() {
  const [root, setRoot] = useState<React.JSX.Element | null>(null);
  const [aiResponse, setAiResponse] = useState<string>("");
  var airesponse = ""
  const updateAIResponse = useCallback((response: string) => {
    airesponse += response;
    setAiResponse(airesponse);
  }, [aiResponse]);

  const handleClick = useCallback(() => {
    // var isRootNull = root === null;
    // getValidChunks((chunk) => {
    //   console.log("Received chunk:", chunk);
    //   if(isRootNull) {
    //     setRoot(chunk);
    //     isRootNull = false;
    //   }
    // }, updateAIResponse);
    UIBuilderService.getLesson((root) => {
      console.log("Received root:", root);
      setRoot(root);
    })
  }, [aiResponse, root]);

  useEffect(() => {
    // const refQueue = new Set<{name: string, res: (component: React.JSX.Element) => void}>();
    // const parsed = parseChunk("root", `Column([Text("A) Hey"), temp])`, refQueue);
    // const temp = parseChunk("temp", `Text("Hello, World!")`, refQueue);
    // console.log("Parsed root:", parsed, temp);
  }, []);

  return <div>
    <button onClick={handleClick}>Generate Lesson</button>
    <p className="AIResponse">{aiResponse}</p>
    <div className="Lesson">
      {root}
    </div>
  </div>;
}

async function getValidChunks(onChunkOut: (chunk: React.JSX.Element) => void, updateAIResponse: (response: string) => void) {
  const response = await fetch("http://localhost:8000/lesson", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    }
  })

  const pendingRefs = new Set<{name: string, res: (component: React.JSX.Element) => void}>();

  const { body } = response
  if(body) {
    const decoder = new TextDecoder()
    let buffer = ""

    const onValidCode = (chunk: string) => {
      const [variable, data] = chunk.split("=").map(s => s.trim())
      console.log(chunk)
      onChunkOut(parseChunk(variable, data, pendingRefs))
    }

    for await (const chunk of body) {
      const text = decoder.decode(chunk)
      updateAIResponse(text)

      buffer = splitValidCode(buffer + text, onValidCode)
    }
    buffer = splitValidCode(buffer, onValidCode)

    console.log("remaining:", buffer)
  }
}

function splitValidCode(str: string, onChunk: (chunk: string) => void): string {
  const bracketStack: string[] = [];
  const bracketPairs: { [key: string]: string } = {
    '(': ')',
    '{': '}',
    '[': ']',
  };
  var openedQuote = null;

  var started = false;

  if(![...str].some(char => Object.keys(bracketPairs).includes(char))) {
    return str;
  }

  let lastValidIndex = -1;
  for (let i = 0; i < str.length; i++) {
    const char = str[i];

    if (['"', "'"].includes(char)) {
      if (openedQuote === char) {
        openedQuote = null;
      } else if (!openedQuote) {
        openedQuote = char;
      }
    }
    if(openedQuote) continue;

    if (bracketPairs[char]) {
      // If it's an opening bracket, push it onto the stack
      bracketStack.push(char);
      started = true;
    } else if (Object.values(bracketPairs).includes(char)) {
      // If it's a closing bracket, check if it matches the last opening bracket
      const lastOpeningBracket = bracketStack.pop();
      if (lastOpeningBracket === undefined || bracketPairs[lastOpeningBracket] !== char) {
        return str; // Mismatched or unbalanced brackets
      }
    }

    if(bracketStack.length === 0 && started) {
      const chunk = str.slice(lastValidIndex + 1, i + 1).replace(/#.*/g, "").trim();
      onChunk(chunk); // Call the callback with the valid chunk
      started = false;
      lastValidIndex = i;
    }
  }

  if(lastValidIndex !== -1) {
    return str.slice(lastValidIndex + 1);
  }

  return str;
}

function Column(args: any) {
  const [ children ] = Object.values(args) as any[];
  const columnChildren = children.map((child: any, index: number) => {
    console.log("Column child:", child, index);
    if(index == 0){
      return cloneElement(child, { className: "Heading" })
    }
    return child;
  });
  return createElement("div", { className: "Column" }, ...columnChildren as any[]);
}

function Row(args: any) {
  const [ children ] = Object.values(args);
  return createElement("div", { className: "Row" }, ...children as any[]);
}

function Card(args: any) {
  const [ children ] = Object.values(args);

  return createElement("div", { className: "Card" }, children as any);
}

function Text(args: any) {
  const { className = "Text", ...textArgs } = args;
  const [text] = Object.values(textArgs);
  return createElement("span", { className: "Text" }, text as string);
}

function List(args: any) {
  const [ children ] = Object.values(args);
  return createElement("ul", { className: "List" }, ...(children as any[]).map((child: any) => createElement("li", null, child)));
}

function Ref({ name, promise }: { name: string; promise: Promise<React.JSX.Element> }) {
  const deferred = useDeferredValue(promise);

  return <Suspense fallback={<div className="Ref">{name.replace(/[_-]/g, " ")}</div>}>
    {deferred}
  </Suspense>
}

const catalog: { [key: string]: (...args: any[]) => React.JSX.Element; } = {
  Card: (...args: any[]) => <Card {...args} />,
  Text: (...args: any[]) => <Text {...args} />,
  Column: (...args: any[]) => <Column {...args} />,
  Row: (...args: any[]) => <Row {...args} />,
  List: (...args: any[]) => <List {...args} />,
  DEFAULT: (...args: any[]) => <div>DEFAULT: {args[0]}</div>,
}

function parseChunk(variable: string, chunkData: string, pendingRefs: Set<{name: string, res: (component: React.JSX.Element) => void}>): any {
  let source = chunkData.trim();
  let index = 0;

  function skipWhitespace() {
    while (/\s/.test(source[index] || '') && index < source.length) {
      index++;
    }
  }

  function parseString() {
    const quote = source[index++];
    let value = '';

    while (index < source.length) {
      const char = source[index++];
      if (char === quote) {
        return value;
      }
      if (char === '\\' && index < source.length) {
        const escaped = source[index++];
        value += escaped === 'n' ? '\n' : escaped === 'r' ? '\r' : escaped === 't' ? '\t' : escaped;
      } else {
        value += char;
      }
    }

    throw new SyntaxError('Unterminated string');
  }

  function parseList(opening: string, closing: string) {
    index++;
    const values = [];
    skipWhitespace();

    while (source[index] !== closing) {
      if (index >= source.length) {
        throw new SyntaxError(`Expected '${closing}'`);
      }

      values.push(parseValue());
      skipWhitespace();

      if (source[index] === ',') {
        index++;
        skipWhitespace();
      } else if (source[index] !== closing) {
        throw new SyntaxError(`Expected ',' or '${closing}'`);
      }
    }

    index++;
    return values;
  }

  function createComponent(type: string, args: any[]): any {
    const catalogEntry = catalog[type.trim()] || catalog.DEFAULT;
    const component = catalogEntry(...args);
    return component;
  }

  function parseValue(): any {
    let value = parsePrimary();
    skipWhitespace();

    while (source[index] === '+') {
      index++;
      const next = parsePrimary();
      if (typeof value !== 'string' || typeof next !== 'string') {
        throw new SyntaxError('String concatenation requires string operands');
      }
      value += next;
      skipWhitespace();
    }

    return value;
  }

  function parsePrimary(): any {
    skipWhitespace();
    const char = source[index];

    if (char === '[') {
      return parseList('[', ']');
    }
    if (char === '"' || char === "'") {
      return parseString();
    }
    if (char === '(') {
      return parseList('(', ')');
    }

    const start = index;
    while (index < source.length && !/[\s()[\],+]/.test(source[index])) {
      index++;
    }
    if (start === index) {
      throw new SyntaxError(`Unexpected character '${char ?? ''}'`);
    }

    const name = source.slice(start, index);
    skipWhitespace();

    if (source[index] !== '(') {
      if (name === 'true') return true;
      if (name === 'false') return false;
      if (name === 'null') return null;
      if (/^-?\d+(\.\d+)?$/.test(name)) return Number(name);

      const promise = new Promise((resolve) => {
        pendingRefs.add({name, res: (component) => {
          resolve(component);
        }});
      }) as Promise<React.JSX.Element>;
      return <Ref name={name} promise={promise} />;
    }

    const args = parseList('(', ')');
    return createComponent(name, args);
  }

  const result = parseValue();
  skipWhitespace();
  if (index !== source.length) {
    throw new SyntaxError(`Unexpected input at position ${index}`);
  }

  pendingRefs.forEach(ref => {
    if(ref.name === variable) {
      ref.res(result);
      pendingRefs.delete(ref);
    }
  });

  return result;
}