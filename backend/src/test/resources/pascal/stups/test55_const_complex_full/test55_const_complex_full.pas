program ComplexFull;
var globalA, globalB: integer;

procedure Proc(p: integer);
var loc: integer;
begin
    loc := 100;
    globalA := 50;
end;

function Func(p: integer): integer;
var res: integer;
begin
    res := 0;
    if (p > 10) then
        res := 1
    else
        res := 2;

    Func := res;
end;

begin
    globalA := 10;
    globalB := 20;

    Proc(1);

    while (globalA < 20) do begin
        globalA := globalA + 1;
    end;

    writeln(globalA);
end.