import { NUMBER_SCALE } from "../constants/dynamic-form.constants";

/** The step a value of `decimals` decimals moves in, at 1/10 000. */
const stepOf = (decimals: number): number => 10 ** (NUMBER_SCALE - decimals);

export default stepOf;
