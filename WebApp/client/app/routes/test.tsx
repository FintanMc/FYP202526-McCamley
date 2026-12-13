import { createElement, useEffect, useState } from "react";
import { UIBuilderService, type UIBuilderState } from "~/service/UIBuilderService";

export default function Test() {
  
  const onClick = () => {
    UIBuilderService.getLesson((state: UIBuilderState) => {
      setUiState(structuredClone(state.objects));
    });
  };

  const [uiState, setUiState] = useState<any[]>([
    { 
      name: "root",
      object: { 
          fn: "Card",
          args: [
            {
              fn: "Column", 
              args: [
                { fn: "Text", args: ["Lesson Generator"] },
                { fn: "Button", args: [{fn: "Text", args: ["Generate Lesson"]}, onClick] },
                { 
                  fn: "Column",
                  args: [
                    { fn: "Text", args: [] },
                    { ref: "temp" },
                  ]
                },
                { 
                  fn: "Column",
                  args: [
                    { fn: "Row", args: [
                      { fn: "Text", args: ["This is a row"] },
                      { fn: "Text", args: ["This is a row"] },
                      { fn: "Text", args: ["This is a row"] },
                    ] },
                    { fn: "Row", args: [
                      { fn: "Text", args: ["This is a row"] },
                      { fn: "Text", args: ["This is a row"] },
                    ] },
                  ]
                },
                { ref: "this is a ref"},
              ]
            }
          ]  
      }
    },
    {
      name: "temp",
      object: { 
        fn: "Text", 
        args: ["ref test"] 
      }
    }
  ]);

  return <>
    {/* <div className="AIResponse">{JSON.stringify(uiState, null, 2)}</div> */}
    <div className="Lesson">
      {argsToElements([uiState[0]?.object], uiState)}
    </div>
  </>
}

function argsToElements(args: any[], state: any[]): any[] | null {
  if(!args) return null;

  function CatalogComponent (type: string, children: any[] | null) {
    const Component = catalog[type as keyof typeof catalog];
    if (!Component) return null;
    return Component(...(children || []));
  }

  const result = args.map((arg) => {
    if(!arg) return null;
    if (typeof arg === "string" || typeof arg === "number" || typeof arg === "boolean" || typeof arg === "function") {
      return arg;
    }
    if (arg.ref) {
      const refObject = state.find(item => item.name === arg.ref);
      if (refObject) {
        return CatalogComponent(refObject.object.fn, argsToElements(refObject.object.args, state));
      }
      return Ref(arg.ref);
    }
    return CatalogComponent(arg.fn, argsToElements(arg.args, state));
  });
  return result;
}

function Column(...children: React.ReactNode[]) {
  return <div className="Column">{children}</div>;
}

function Row(...children: React.ReactNode[]) {
  return <div className="Row">{children}</div>;
}

function Card(content: React.ReactNode) {
  return <div className="Card">{content}</div>;
}

function Text(text: string) {
  return <span className="Text">{[...(text || "")].map((char) => <span className="fadeIn">{char}</span>)}</span>;
}

function List(...items: React.ReactNode[]) {
  return <ul className="List">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>;
}

function Button(content: React.ReactNode, onClick: () => void) {
  return <button className="Button" onClick={onClick}>{content}</button>;
}

function Ref(ref: string) {
  return <div className="Ref">{ref.replace(/[_-]/g, " ")}</div>;
}

const catalog: Record<string, (...args: any[]) => any> = {
  Column,
  Row,
  Card,
  Text,
  List,
  Ref,
  Button,
}