// The app takes its types from the website's code, which is written for Node and the web.
/// <reference types="node" />
interface FormData {
  entries(): IterableIterator<[string, FormDataEntryValue]>;
}
type FormDataEntryValue = File | string;
