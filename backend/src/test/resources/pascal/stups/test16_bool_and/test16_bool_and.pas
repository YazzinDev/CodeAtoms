program test16;
var a, b: boolean;
begin
  a := true;
  b := false;
  if a and b then writeln('fail') else writeln('ok');
end.