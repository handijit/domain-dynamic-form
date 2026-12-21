/** What a call refused with; a call that passes fails the test. */
const refusal = (call: () => unknown) => {
  try {
    call();
  } catch (error) {
    return error as {
      code: string;
      message: string;
      fields?: { field: string; message: string }[];
    };
  }
  throw new Error("nothing was refused");
};

export { refusal };
