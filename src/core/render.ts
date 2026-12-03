/** Deterministic extension registry. Later extensions wrap earlier ones. */
export type Extension<T> = (next:()=>T)=>T;
export function createPipeline<T>() {
  const extensions = new Map<string,Extension<T>>();
  return {
    register(id:string,extension:Extension<T>):void {
      if(extensions.has(id)) throw new Error('Duplicate extension: '+id);
      extensions.set(id,extension);
    },
    run(base:()=>T):T {
      const chain = [...extensions.values()].reduce<()=>T>((next,extension)=>()=>extension(next),base);
      return chain();
    },
    names():string[]{return [...extensions.keys()];}
  };
}
export const renderPipeline=createPipeline<void>();
export const pagePipeline=createPipeline<string>();
