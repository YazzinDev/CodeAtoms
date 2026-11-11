program writetypes;
var
  i: integer;
  d: double;
  b: boolean;
  s: string;
begin
  i := 42;
  d := 3.14;
  b := true;
  s := 'TestString';

  writeln(i);
  writeln(d);
  writeln(b);
  writeln(s);

  writeln(100);
  writeln(1.5);
  writeln(false);
  writeln('Direct Literal');
end.