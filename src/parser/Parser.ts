import { TokenKind } from "$/lexer/constants.ts";
import Lexer from "$/lexer/Lexer.ts";
import ArrayResult from "$/parser/results/ArrayResult.ts";
import DictionaryResult from "$/parser/results/DictionaryResult.ts";
import type { ParserOptions, Token } from "$/types.ts";

export default class Parser {
  private static getTokens(input: string): Token[] {
    return [...new Lexer(input).lex()];
  }

  private static getResult(options: ParserOptions) {
    switch (options.type) {
      case "array":
        return new ArrayResult(options.mapper);
      case "dictionary":
        return new DictionaryResult(options.mapper);
    }
  }

  private readonly tokens: Token[];
  private index: number;

  public constructor(input: string) {
    this.tokens = Parser.getTokens(input);
    this.index = 0;
  }

  public parse(options: ParserOptions) {
    const result = Parser.getResult(options);
    let doubleQuoteAllowed = true;
    let rowStarted = false;
    let token: Token;

    do {
      token = this.next();

      switch (token.kind) {
        case TokenKind.EndOfFile: {
          // A trailing line break already saved its row. Preserve the empty-input default.
          if (rowStarted || (this.index === 1 && !options.ignoreEmptyLines))
            result.saveCurrentRow();
          break;
        }
        case TokenKind.Bad: {
          throw new Error(`Unexpected token at ${token.position}.`);
        }
        case TokenKind.FieldValue: {
          rowStarted = true;
          result.setCurrentValue(token.value);
          doubleQuoteAllowed = false;
          break;
        }
        case TokenKind.Comma: {
          rowStarted = true;
          result.saveCurrentField();
          doubleQuoteAllowed = true;
          break;
        }
        case TokenKind.DoubleQuote: {
          if (!doubleQuoteAllowed)
            throw new Error(`Unexpected double quote at ${token.position}.`);

          result.setCurrentValue(this.handleDoubleQuote());
          rowStarted = true;
          doubleQuoteAllowed = false;
          break;
        }
        case TokenKind.LineBreak: {
          if (rowStarted || !options.ignoreEmptyLines)
            result.saveCurrentRow();
          rowStarted = false;
          doubleQuoteAllowed = true;
          break;
        }
      }
    } while (token.kind !== TokenKind.EndOfFile);

    return result.getRows();
  }

  private getToken(index: number): Token {
    index = Math.min(index, this.tokens.length - 1);
    return this.tokens[index];
  }

  private next(): Token {
    return this.getToken(this.index++);
  }

  private handleDoubleQuote(): string {
    const textToken = this.next();

    if (textToken.kind !== TokenKind.FieldValue)
      throw new Error(`Unexpected token at ${textToken.position}: expected field value.`);

    const doubleQuoteToken = this.next();

    if (doubleQuoteToken.kind !== TokenKind.DoubleQuote)
      throw new Error(`Unexpected token at ${textToken.position}: expected double quote.`);

    return textToken.value;
  }
}
