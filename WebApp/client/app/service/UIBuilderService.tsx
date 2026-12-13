
export interface UIBuilderState {
  stack: any[];
  objects: any[];
  varPoiner: string;
  openedString: string;
  openedComment: boolean;
}

export class UIBuilderService {
  static async getLesson(onStateUpdate: (state: UIBuilderState) => void  ): Promise<UIBuilderState> {
    const response = await fetch("http://localhost:8000/lesson", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      }
    })

    const state: UIBuilderState = {
      stack: [],
      objects: [],
      varPoiner: '',
      openedString: '',
      openedComment: false,
    };

    const { body } = response
    if(body) {
      const decoder = new TextDecoder()
      let buffer = ""

      for await (const chunk of body) {
        const text = decoder.decode(chunk).replace(/\r/g, '');

        buffer = parseBuffer(text, buffer, state)
        onStateUpdate?.(state);
      }
    }

    return state;
  }
}

function parseBuffer(chunk: string, buffer: string, state: UIBuilderState): string {
  for (let i = 0; i < chunk.length; i++) {
    const char = chunk[i];
    const lastItem = state.stack[state.stack.length - 1];

    if(state.openedComment) {
      if(char === "\n") {
        state.openedComment = false;
      }
      continue;
    }

    if (state.openedString){
      if(char === state.openedString){
        state.openedString = '';
        if(!buffer) lastItem.object.args.pop();
        buffer = '';
        continue;
      }
      buffer += char;
      lastItem.object.args[0] = buffer;
      continue;
    }

    if (char === '=') {
      if (state.openedString) continue;
      state.varPoiner = buffer.trim();
      buffer = '';
    }
    else if (char === '(') {
      if (state.openedString) continue;
      const object = { fn: buffer.trim(), args: [] };
      if (lastItem?.object) {
        if (Array.isArray(lastItem.object)) {
          lastItem.object.push(object);
        } else {
          lastItem.object.args.push(object);
        }
      }
      if (state.varPoiner) {
        state.objects.push({ name: state.varPoiner, object });
        state.varPoiner = '';
      }
      state.stack.push({ char, object });

      buffer = '';
    }
    else if (char === ')') {
      if (state.openedString) continue;
      state.stack.pop();
      buffer = '';
    }
    else if (char === '[') {
      if (state.openedString) continue;
      state.stack.push({ char, object: lastItem?.object.args });
      buffer = '';
    }
    else if (char === ']') {
      if (state.openedString) continue;
      state.stack.pop();
      buffer = '';
    }
    else if ([',', '\n'].includes(char)) {
      if (state.openedString) continue;
      if (lastItem?.object?.args) {
        buffer.trim() && (lastItem.object.args.push(buffer.trim()));
      }
      else if (buffer.trim() && Array.isArray(lastItem?.object)) {
        lastItem.object.push({ ref: buffer.trim() });
      }
      buffer = '';
    }
    else if (["\"", "\'"].includes(char)) {
      if (lastItem?.object?.fn == "Text") {
        lastItem.object.args.push("");
        state.openedString = char;
      }
    }
    else if (char === '#') {
      state.openedComment = true;
      buffer = '';
    }
    else {
      buffer += char;
    }
  }
  return buffer;
}