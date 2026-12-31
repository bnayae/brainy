/** One of a list whose length is known here. */
export const nth = <X>(list: ArrayLike<X>, i: number) => list[i] as X;
