#!/bin/bash
# What [ says when a variable is empty or has spaces in it.
say() { sed 's/.*: \[: /[: /'; }
EMPTY=
TWO="a b"
{ [ $EMPTY -gt 3 ]; echo "status $?"; } 2>&1 | say
{ [ $EMPTY = 3 ]; echo "status $?"; } 2>&1 | say
{ [ $TWO = 3 ]; echo "status $?"; } 2>&1 | say
{ [ $TWO ]; echo "status $?"; } 2>&1 | say
{ [ a b c ]; echo "status $?"; } 2>&1 | say
{ [ "$EMPTY" = 3 ]; echo "status $?"; } 2>&1 | say
{ [ "$TWO" -gt 3 ]; echo "status $?"; } 2>&1 | say
