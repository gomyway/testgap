<!-- testgap -->

### TestGap

0 generated, 0 pass on head, 0 verified, 0 dropped

No verified tests.

## Dropped tests

- no file (`source/core/Ky.ts#Ky.create`): generation failed (model): model returned an empty answer: text was empty (HTTP 200, finish_reason: length)
- no file (`source/core/Ky.ts#Ky.create`): generation failed (compile): <workspace>/.testgap/create.testgap.test.ts(17,60): error TS2322: Type '(request: Request) => Promise<Response>' is not assignable to type '(input: Input, init?: RequestInit | undefined) => Promise<Response>'.
  Types of parameters 'request' and 'input' are incompatible.
    Type 'Input'

## Run details

- model: `glm-5p3`
- tokens: 14908
- estimated cost: not estimated (Approximate public list price, USD per 1M tokens; verify against the provider's pricing page.)
- duration: 89639 ms
- version: 0.1.0
