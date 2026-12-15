# How C works

## Why C?
C is close to the hardware, fast, and the base of operating systems, embedded code and many other languages. Learning it teaches you how computers really run programs.

## From source code to a running program
1. You write **source code** in a `.c` file.
2. The **compiler** translates it into machine code.
3. The result is an **executable** your computer can run.

```
hello.c  --compile-->  hello (executable)  --run-->  output
```

## Your first program
```c
#include <stdio.h>

int main(void) {
    printf("Hello, C!\n");
    return 0;
}
```

- `#include <stdio.h>` brings in input/output functions such as `printf`.
- `int main(void)` is where every C program starts running.
- `printf(...)` prints text. `\n` means "new line".
- `return 0;` tells the system the program finished successfully.
- Every statement ends with a semicolon `;`.

## Try it
Edit the message in the example, run it, and see the output change.

## Key points
- C is compiled, not interpreted.
- Execution starts at `main`.
- Missing a `;` or `#include` is the most common beginner error.

## Now do the activities
Complete the activities below. You need 80% and all required ones to unlock the next topic.
